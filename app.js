/*!
 * app.js — Lógica de UI, pre-permiso y consumo de geo-helper.js
 * PWA · Tema 6.3 · JavaScript Vanilla, asincronía basada en Promises
 */
(function () {
  'use strict';

  var CLAVE_HISTORIAL = 'georeporte.historial.v1';
  var MAX_HISTORIAL = 20;

  var ZONAS = [
    { id: 'centro', nombre: 'Centro / Casco histórico', latitud: 19.4326, longitud: -99.1332 },
    { id: 'norte', nombre: 'Zona Norte', latitud: 19.5320, longitud: -99.1630 },
    { id: 'sur', nombre: 'Zona Sur', latitud: 19.3200, longitud: -99.1500 },
    { id: 'oriente', nombre: 'Zona Oriente', latitud: 19.4100, longitud: -98.9800 },
    { id: 'poniente', nombre: 'Zona Poniente', latitud: 19.3900, longitud: -99.2600 },
    { id: 'otra', nombre: 'Otra zona (solo referencia)', latitud: null, longitud: null }
  ];

  var SUCURSALES = [
    { nombre: 'Sucursal Centro', direccion: 'Av. Juárez 120', latitud: 19.4326, longitud: -99.1332 },
    { nombre: 'Sucursal Norte', direccion: 'Calz. Vallejo 480', latitud: 19.5320, longitud: -99.1630 },
    { nombre: 'Sucursal Sur', direccion: 'Av. Universidad 900', latitud: 19.3200, longitud: -99.1500 },
    { nombre: 'Sucursal Oriente', direccion: 'Av. Zaragoza 210', latitud: 19.4100, longitud: -98.9800 },
    { nombre: 'Sucursal Poniente', direccion: 'Av. Observatorio 55', latitud: 19.3900, longitud: -99.2600 }
  ];

  var ETIQUETAS_PERMISO = {
    granted: 'Permiso concedido',
    denied: 'Permiso bloqueado',
    prompt: 'Permiso sin decidir',
    desconocido: 'Permiso desconocido'
  };

  var NOMBRES_CONTEXTO = {
    reporte: 'Reporte',
    rapida: 'Búsqueda rápida',
    manual: 'Zona manual'
  };

  var NOMBRES_CALIDAD = {
    alta: 'GPS alta',
    media: 'aproximada',
    baja: 'aproximada',
    manual: 'sin GPS',
    desconocida: 'sin dato'
  };

  var estado = {
    permiso: 'prompt',
    panel: 'idle',
    ubicacion: null,
    leyendo: false,
    buscandoSucursales: false,
    sucursalesVisibles: false,
    historial: [],
    opciones: { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    instalacion: null,
    detenerVigilancia: null,
    botonAdjuntarHtml: ''
  };

  var el = {};
  var temporizadorToast = null;
  var temporizadorResize = null;

  /* ------------------------------------------------------------------ */
  /* Utilidades DOM                                                      */
  /* ------------------------------------------------------------------ */

  function $(selector, raiz) {
    return (raiz || document).querySelector(selector);
  }

  function $$(selector, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(selector));
  }

  function crearIcono(id, clases) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icono' + (clases ? ' ' + clases : ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  /* ------------------------------------------------------------------ */
  /* Inicio                                                              */
  /* ------------------------------------------------------------------ */

  function iniciar() {
    cachearElementos();
    construirZonas();
    cargarHistorial();
    vincularEventos();
    leerOpciones();
    actualizarRed();
    evaluarContexto();
    refrescarPermiso();
    vigilarPermiso();
    prepararInstalacion();
    registrarServiceWorker();

    if (el.anio) {
      el.anio.textContent = String(new Date().getFullYear());
    }
  }

  function cachearElementos() {
    el.chipContexto = $('#chip-contexto');
    el.chipRed = $('#chip-red');
    el.chipPermiso = $('#chip-permiso');
    el.avisoContexto = $('#aviso-contexto');
    el.panelGeo = $('#panel-geo');

    el.btnAdjuntar = $('#btn-adjuntar');
    el.btnConfirmar = $('#btn-confirmar');
    el.btnZonaPrompt = $('#btn-zona-prompt');

    el.cargaTitulo = $('#carga-titulo');
    el.cargaNota = $('#carga-nota');

    el.radarCanvas = $('#radar-canvas');
    el.radarEtiqueta = $('#radar-etiqueta');

    el.resBadge = $('#res-badge');
    el.resPrecisionValor = $('#res-precision-valor');
    el.resPrecisionUnidad = $('#res-precision-unidad');
    el.resCalidad = $('#res-calidad');
    el.resLat = $('#res-lat');
    el.resLng = $('#res-lng');
    el.resOrigen = $('#res-origen');
    el.resHora = $('#res-hora');
    el.resExtra = $('#res-extra');
    el.resConfig = $('#res-config');
    el.resNota = $('#res-nota');

    el.btnRemedir = $('#btn-remedir');
    el.btnZonaExito = $('#btn-zona-exito');

    el.errorMensaje = $('#error-mensaje');
    el.errorPista = $('#error-pista');
    el.btnReintentar = $('#btn-reintentar');
    el.btnReintentarRapido = $('#btn-reintentar-rapido');
    el.btnZonaError = $('#btn-zona-error');

    el.btnVerificarPermiso = $('#btn-verificar-permiso');
    el.btnZonaDenied = $('#btn-zona-denied');

    el.formManual = $('#form-manual');
    el.zonaManual = $('#zona-manual');
    el.detalleManual = $('#detalle-manual');
    el.manualError = $('#manual-error');
    el.btnCerrarManual = $('#btn-cerrar-manual');

    el.optAlta = $('#opt-alta');
    el.optTimeout = $('#opt-timeout');
    el.optMaxAge = $('#opt-maxage');
    el.opcionesNota = $('#opciones-nota');

    el.formReporte = $('#form-reporte');
    el.reporteTitulo = $('#reporte-titulo');
    el.reporteDetalle = $('#reporte-detalle');
    el.reporteFeedback = $('#reporte-feedback');

    el.payloadWrap = $('#payload-wrap');
    el.payloadJson = $('#payload-json');
    el.btnCopiar = $('#btn-copiar');

    el.diagValor = $('#diag-valor');
    el.diagMarcador = $('#diag-marcador');

    el.btnSucursales = $('#btn-sucursales');
    el.sucursalesEstado = $('#sucursales-estado');
    el.listaSucursales = $('#lista-sucursales');
    el.comparativa = $('#comparativa');
    el.btnPlanBSucursales = $('#btn-plan-b-sucursales');

    el.historial = $('#historial');
    el.btnLimpiarHistorial = $('#btn-limpiar-historial');

    el.toast = $('#toast');
    el.anio = $('#anio');
    el.btnInstalar = $('#btn-instalar');
  }

  function vincularEventos() {
    el.btnAdjuntar.addEventListener('click', iniciarFlujo);
    el.btnConfirmar.addEventListener('click', function () {
      solicitarLecturaPrincipal(estado.opciones, 'reporte');
    });
    el.btnZonaPrompt.addEventListener('click', abrirPlanB);

    el.btnRemedir.addEventListener('click', function () {
      solicitarLecturaPrincipal(estado.opciones, 'reporte');
    });
    el.btnZonaExito.addEventListener('click', abrirPlanB);

    el.btnReintentar.addEventListener('click', function () {
      solicitarLecturaPrincipal(estado.opciones, 'reporte');
    });
    el.btnReintentarRapido.addEventListener('click', reintentarRapido);
    el.btnZonaError.addEventListener('click', abrirPlanB);

    el.btnVerificarPermiso.addEventListener('click', verificarPermiso);
    el.btnZonaDenied.addEventListener('click', abrirPlanB);

    el.formManual.addEventListener('submit', usarZonaManual);
    el.btnCerrarManual.addEventListener('click', function () {
      mostrarFormularioManual(false);
    });

    el.optAlta.addEventListener('change', leerOpciones);
    el.optTimeout.addEventListener('change', leerOpciones);
    el.optMaxAge.addEventListener('change', leerOpciones);

    el.formReporte.addEventListener('submit', prepararReporte);
    el.btnCopiar.addEventListener('click', copiarPayload);
    el.reporteTitulo.addEventListener('input', renderizarPayload);
    el.reporteDetalle.addEventListener('input', renderizarPayload);

    el.btnSucursales.addEventListener('click', buscarSucursales);
    el.btnPlanBSucursales.addEventListener('click', abrirPlanB);
    el.btnLimpiarHistorial.addEventListener('click', limpiarHistorial);

    window.addEventListener('online', actualizarRed);
    window.addEventListener('offline', actualizarRed);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        refrescarPermiso();
      }
    });

    window.addEventListener('resize', function () {
      if (temporizadorResize) {
        clearTimeout(temporizadorResize);
      }
      temporizadorResize = window.setTimeout(function () {
        if (estado.ubicacion && estado.panel === 'success') {
          dibujarRadar(estado.ubicacion);
        }
      }, 150);
    });

    estado.botonAdjuntarHtml = el.btnAdjuntar.innerHTML;
  }

  /* ------------------------------------------------------------------ */
  /* Estado general                                                      */
  /* ------------------------------------------------------------------ */

  function actualizarRed() {
    var enLinea = navigator.onLine !== false;
    el.chipRed.textContent = enLinea ? 'En línea' : 'Sin conexión';
    el.chipRed.dataset.estado = enLinea ? 'ok' : 'warn';
  }

  function evaluarContexto() {
    var seguro = window.isSecureContext === true && window.location.protocol !== 'file:';
    el.chipContexto.textContent = seguro ? 'Contexto seguro' : 'Sin HTTPS';
    el.chipContexto.dataset.estado = seguro ? 'ok' : 'warn';
    el.avisoContexto.hidden = seguro;
  }

  function actualizarChipPermiso(nuevoEstado) {
    estado.permiso = nuevoEstado;
    el.chipPermiso.textContent = ETIQUETAS_PERMISO[nuevoEstado] || ETIQUETAS_PERMISO.desconocido;
    el.chipPermiso.dataset.estado = nuevoEstado;
  }

  function refrescarPermiso() {
    GeoHelper.consultarEstadoPermisoGeo()
      .then(function (nuevoEstado) {
        var anterior = estado.permiso;
        actualizarChipPermiso(nuevoEstado);
        if (anterior === 'denied' && nuevoEstado === 'granted') {
          mostrarToast('Permiso de ubicación reactivado', 'exito');
        }
      })
      .catch(function () {
        actualizarChipPermiso('desconocido');
      });
  }

  function vigilarPermiso() {
    GeoHelper.vigilarEstadoPermisoGeo(function (nuevoEstado) {
      actualizarChipPermiso(nuevoEstado);
      if (nuevoEstado === 'denied' && (estado.panel === 'prompt' || estado.panel === 'loading')) {
        mostrarPanel('denied');
        mostrarFormularioManual(true, false);
      }
    }).then(function (detener) {
      estado.detenerVigilancia = detener;
    });
  }

  function mostrarToast(mensaje, tipo) {
    if (temporizadorToast) {
      clearTimeout(temporizadorToast);
    }
    el.toast.textContent = mensaje;
    el.toast.dataset.tipo = tipo || '';
    el.toast.classList.add('toast--visible');
    temporizadorToast = window.setTimeout(function () {
      el.toast.classList.remove('toast--visible');
    }, 3800);
  }

  /* ------------------------------------------------------------------ */
  /* Flujo de pre-permiso                                                */
  /* ------------------------------------------------------------------ */

  function iniciarFlujo() {
    if (estado.leyendo) {
      return;
    }

    mostrarFormularioManual(false);
    el.btnAdjuntar.disabled = true;
    el.btnAdjuntar.textContent = 'Consultando permiso…';

    GeoHelper.consultarEstadoPermisoGeo()
      .then(function (estadoPermiso) {
        restaurarBotonAdjuntar();
        actualizarChipPermiso(estadoPermiso);

        if (estadoPermiso === 'granted') {
          solicitarLecturaPrincipal(estado.opciones, 'reporte');
        } else if (estadoPermiso === 'denied') {
          mostrarPanel('denied');
          mostrarFormularioManual(true, false);
        } else {
          mostrarPanel('prompt');
        }
      })
      .catch(function () {
        restaurarBotonAdjuntar();
        mostrarPanel('prompt');
      });
  }

  function restaurarBotonAdjuntar() {
    el.btnAdjuntar.disabled = false;
    el.btnAdjuntar.innerHTML = estado.botonAdjuntarHtml;
  }

  function solicitarLecturaPrincipal(opciones, contexto) {
    if (estado.leyendo) {
      return;
    }

    var config = opciones || estado.opciones;
    var altaPrecision = config.enableHighAccuracy !== false;

    estado.leyendo = true;
    mostrarFormularioManual(false);
    mostrarPanel('loading');

    el.cargaTitulo.textContent = altaPrecision ? 'Solicitando coordenadas…' : 'Lectura rápida en curso…';
    el.cargaNota.textContent = altaPrecision
      ? 'Acepta el permiso en el diálogo del navegador. En laptops sin GPS puede tardar hasta ' + Math.round(config.timeout / 1000) + ' s.'
      : 'Sin GPS: el navegador usará Wi-Fi o dirección IP. Suele responder más rápido, con menor precisión.';

    GeoHelper.obtenerUbicacionActual(config)
      .then(function (ubicacion) {
        estado.leyendo = false;
        aplicarUbicacion(ubicacion, contexto || 'reporte', config);
        actualizarChipPermiso('granted');
      })
      .catch(function (error) {
        estado.leyendo = false;
        manejarErrorPrincipal(error, config);
      });
  }

  function reintentarRapido() {
    solicitarLecturaPrincipal(
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      'reporte'
    );
  }

  function verificarPermiso() {
    el.btnVerificarPermiso.disabled = true;

    GeoHelper.consultarEstadoPermisoGeo()
      .then(function (estadoPermiso) {
        el.btnVerificarPermiso.disabled = false;
        actualizarChipPermiso(estadoPermiso);

        if (estadoPermiso === 'granted') {
          solicitarLecturaPrincipal(estado.opciones, 'reporte');
        } else if (estadoPermiso === 'denied') {
          mostrarToast('El permiso sigue bloqueado. Revisa los ajustes del sitio.', 'error');
        } else {
          mostrarPanel('prompt');
          mostrarToast('El navegador volverá a preguntar. Pulsa “Compartir mi ubicación”.');
        }
      })
      .catch(function () {
        el.btnVerificarPermiso.disabled = false;
        mostrarPanel('prompt');
      });
  }

  function manejarErrorPrincipal(error, opciones) {
    var tipo = error.tipo || 'DESCONOCIDO';

    if (tipo === 'PERMISSION_DENIED') {
      actualizarChipPermiso('denied');
      mostrarPanel('denied');
      mostrarFormularioManual(true, false);
      mostrarToast('Permiso bloqueado: activamos el plan B manual', 'error');
      return;
    }

    el.errorMensaje.textContent = error.message || 'No fue posible obtener la ubicación.';
    el.errorPista.textContent = pistaParaError(tipo, opciones);
    el.btnReintentarRapido.hidden = !(tipo === 'TIMEOUT' || tipo === 'POSITION_UNAVAILABLE' || (opciones && opciones.enableHighAccuracy));
    mostrarPanel('error');
    mostrarFormularioManual(true, false);

    if (tipo === 'CONTEXTO_INSEGURO') {
      el.avisoContexto.hidden = false;
    }

    mostrarToast('No se pudo obtener la ubicación', 'error');
  }

  function pistaParaError(tipo, opciones) {
    if (tipo === 'TIMEOUT') {
      var segundos = opciones ? Math.round(opciones.timeout / 1000) : 8;
      return 'El dispositivo no respondió en ' + segundos + ' s. En laptops sin GPS, enableHighAccuracy: true obliga a escanear Wi-Fi durante más tiempo. Prueba el modo rápido o elige una zona manual.';
    }
    if (tipo === 'POSITION_UNAVAILABLE') {
      return 'No hay señal GPS ni Wi-Fi mapeado disponible. Puedes reintentar, probar el modo rápido o usar una zona manual.';
    }
    if (tipo === 'CONTEXTO_INSEGURO') {
      return 'Abre la app con HTTPS o en localhost. El plan B manual funciona en cualquier contexto.';
    }
    if (tipo === 'NO_SOPORTADO') {
      return 'Este navegador no expone navigator.geolocation. Usa el selector manual.';
    }
    return 'Revisa que el permiso esté activo y vuelve a intentarlo. También puedes elegir una zona manual.';
  }

  function mostrarPanel(nombre) {
    estado.panel = nombre;
    el.panelGeo.dataset.estado = nombre;

    $$('.estado', el.panelGeo).forEach(function (nodo) {
      nodo.hidden = nodo.dataset.para !== nombre;
    });
  }

  function mostrarFormularioManual(mostrar, enfocar) {
    el.formManual.hidden = !mostrar;
    el.manualError.hidden = true;

    if (mostrar && enfocar) {
      window.requestAnimationFrame(function () {
        try {
          el.zonaManual.focus({ preventScroll: true });
        } catch (fallo) {
          el.zonaManual.focus();
        }
      });
    }
  }

  function abrirPlanB() {
    mostrarFormularioManual(true, true);
    var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      el.formManual.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'center' });
    } catch (fallo) {
      el.formManual.scrollIntoView();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Plan B · zona manual                                                */
  /* ------------------------------------------------------------------ */

  function construirZonas() {
    ZONAS.forEach(function (zona, indice) {
      var opcion = document.createElement('option');
      opcion.value = String(indice);
      opcion.textContent = zona.nombre;
      el.zonaManual.appendChild(opcion);
    });
  }

  function usarZonaManual(evento) {
    evento.preventDefault();

    var indice = parseInt(el.zonaManual.value, 10);
    var zona = ZONAS[indice];
    var detalle = el.detalleManual.value.trim();

    if (!zona) {
      mostrarErrorManual('Selecciona una zona válida.');
      return;
    }

    if (zona.id === 'otra' && !detalle) {
      mostrarErrorManual('Escribe una referencia para la opción “Otra zona”.');
      el.detalleManual.focus();
      return;
    }

    var ubicacion = GeoHelper.normalizarUbicacionManual({
      etiqueta: zona.nombre,
      latitud: zona.latitud,
      longitud: zona.longitud,
      detalle: detalle
    });

    aplicarUbicacion(ubicacion, 'manual', null);
    mostrarToast('Zona manual aplicada al reporte', 'exito');
  }

  function mostrarErrorManual(mensaje) {
    el.manualError.textContent = mensaje;
    el.manualError.hidden = false;
  }

  /* ------------------------------------------------------------------ */
  /* Render de la ubicación                                              */
  /* ------------------------------------------------------------------ */

  function aplicarUbicacion(ubicacion, contexto, opciones) {
    estado.ubicacion = ubicacion;

    var esManual = ubicacion.origen === 'manual';
    var calidad = ubicacion.calidad || GeoHelper.clasificarPrecision(ubicacion.precisionMetros);

    el.panelGeo.dataset.origen = esManual ? 'manual' : 'gps';
    el.resBadge.textContent = calidad.etiqueta;
    el.resBadge.dataset.nivel = calidad.nivel;

    if (esManual) {
      el.resPrecisionValor.textContent = '—';
      el.resPrecisionUnidad.textContent = 'sin medición GPS';
    } else if (typeof ubicacion.precisionMetros === 'number') {
      el.resPrecisionValor.textContent = '±' + ubicacion.precisionMetros;
      el.resPrecisionUnidad.textContent = 'metros de margen (accuracy)';
    } else {
      el.resPrecisionValor.textContent = '—';
      el.resPrecisionUnidad.textContent = 'accuracy no disponible';
    }

    el.resCalidad.textContent = calidad.descripcion;
    el.resLat.textContent = formatearCoordenada(ubicacion.latitud, 'lat');
    el.resLng.textContent = formatearCoordenada(ubicacion.longitud, 'lng');
    el.resOrigen.textContent = esManual ? 'Selección manual' : 'GPS / red del dispositivo';
    el.resHora.textContent = formatearHora(ubicacion.timestamp);

    var extras = [];
    if (ubicacion.altitud !== null) {
      extras.push('Altitud ' + ubicacion.altitud + ' m');
    }
    if (ubicacion.rumbo !== null) {
      extras.push('Rumbo ' + ubicacion.rumbo + '°');
    }
    if (ubicacion.velocidad !== null) {
      extras.push('Velocidad ' + ubicacion.velocidad + ' m/s');
    }

    el.resExtra.textContent = extras.length
      ? extras.join(' · ')
      : 'Sin altitud, rumbo ni velocidad: normal en laptops o equipos sin GNSS.';
    el.resExtra.hidden = esManual;

    el.resConfig.textContent = esManual
      ? 'Origen: normalizarUbicacionManual() · sin llamada a navigator.geolocation'
      : 'Config: enableHighAccuracy: ' + opciones.enableHighAccuracy +
        ' · timeout: ' + opciones.timeout +
        ' ms · maximumAge: ' + opciones.maximumAge + ' ms';

    if (esManual) {
      el.resNota.textContent = 'Zona: ' + ubicacion.etiqueta +
        (ubicacion.detalle ? ' · ' + ubicacion.detalle : '') +
        '. El reporte no incluirá coordenadas GPS medidas.';
    } else {
      el.resNota.textContent = notaPorNivel(calidad.nivel);
    }

    if (esManual) {
      el.radarEtiqueta.textContent = ubicacion.latitud !== null ? 'Zona de referencia' : 'Sin coordenadas';
    } else if (typeof ubicacion.precisionMetros === 'number') {
      el.radarEtiqueta.textContent = '±' + ubicacion.precisionMetros + ' m';
    } else {
      el.radarEtiqueta.textContent = 'Sin accuracy';
    }

    el.radarCanvas.setAttribute(
      'aria-label',
      esManual
        ? 'Zona de referencia manual sin medición GPS'
        : 'Radio de confianza de ' + ubicacion.precisionMetros + ' metros'
    );

    mostrarPanel('success');
    mostrarFormularioManual(false);
    actualizarDiagnostico(ubicacion);
    renderizarPayload();
    agregarHistorial(ubicacion, contexto || 'reporte');
    actualizarComparativa();

    window.requestAnimationFrame(function () {
      if (estado.ubicacion === ubicacion) {
        dibujarRadar(ubicacion);
      }
    });

    if (contexto === 'manual' && estado.sucursalesVisibles && ubicacion.latitud !== null) {
      renderizarSucursales(ubicacion, 'Distancias calculadas desde la zona manual seleccionada.');
    }
  }

  function formatearCoordenada(valor, eje) {
    if (typeof valor !== 'number' || !isFinite(valor)) {
      return '—';
    }
    var hemisferio = eje === 'lat'
      ? (valor >= 0 ? 'N' : 'S')
      : (valor >= 0 ? 'E' : 'O');
    return Math.abs(valor).toFixed(6) + '° ' + hemisferio;
  }

  function formatearHora(timestamp) {
    var fecha = new Date(timestamp);
    var hora;

    try {
      hora = fecha.toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (fallo) {
      hora = fecha.toLocaleTimeString();
    }

    var edadSegundos = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
    if (edadSegundos > 5) {
      hora += ' · hace ' + edadSegundos + ' s';
    }

    return hora;
  }

  function notaPorNivel(nivel) {
    if (nivel === 'alta') {
      return 'Lectura de alta precisión: el navegador usó GPS/GNSS o una red Wi-Fi bien mapeada.';
    }
    if (nivel === 'media') {
      return 'Precisión media: probablemente triangulación Wi-Fi o red celular. El radio puede variar si te mueves.';
    }
    if (nivel === 'baja') {
      return 'Precisión baja: posiblemente solo dirección IP (Ethernet o Wi-Fi sin mapeo). Sirve para una zona, no para un punto exacto.';
    }
    return 'El navegador no reportó un margen de error utilizable.';
  }

  /* ------------------------------------------------------------------ */
  /* Diagnóstico y canvas                                                */
  /* ------------------------------------------------------------------ */

  function escalaLog(metros) {
    var minimo = 5;
    var maximo = 5000;
    var valor = Math.min(maximo, Math.max(minimo, Number(metros) || minimo));
    return (Math.log10(valor) - Math.log10(minimo)) / (Math.log10(maximo) - Math.log10(minimo));
  }

  function colorNivel(nivel) {
    if (nivel === 'alta') { return '#059669'; }
    if (nivel === 'media') { return '#d97706'; }
    if (nivel === 'baja') { return '#dc2626'; }
    if (nivel === 'manual') { return '#7c3aed'; }
    return '#64748b';
  }

  function hexRgba(hex, alfa) {
    var limpio = String(hex).replace('#', '');
    var numero = parseInt(limpio, 16);
    return 'rgba(' +
      ((numero >> 16) & 255) + ',' +
      ((numero >> 8) & 255) + ',' +
      (numero & 255) + ',' + alfa + ')';
  }

  function actualizarDiagnostico(ubicacion) {
    if (!ubicacion) {
      return;
    }

    if (ubicacion.origen === 'manual' || typeof ubicacion.precisionMetros !== 'number') {
      el.diagValor.textContent = ubicacion.origen === 'manual' ? 'Zona manual · sin medición' : 'Sin lecturas';
      el.diagMarcador.hidden = true;
      return;
    }

    el.diagValor.textContent = '±' + ubicacion.precisionMetros + ' m · ' + ubicacion.calidad.etiqueta;
    el.diagMarcador.hidden = false;
    el.diagMarcador.dataset.nivel = ubicacion.calidad.nivel;
    el.diagMarcador.style.left = (escalaLog(ubicacion.precisionMetros) * 100) + '%';
  }

  function dibujarRadar(ubicacion) {
    var canvas = el.radarCanvas;
    if (!canvas || typeof canvas.getContext !== 'function') {
      return;
    }

    var ancho = canvas.clientWidth;
    var alto = canvas.clientHeight;
    if (!ancho || !alto) {
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);

    var cx = ancho / 2;
    var cy = alto / 2;
    var maxR = Math.min(ancho, alto) / 2 - 16;
    var color = colorNivel(ubicacion.calidad ? ubicacion.calidad.nivel : 'desconocida');
    var i;

    // Anillos
    ctx.lineWidth = 1;
    for (i = 1; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * i / 4, 0, Math.PI * 2);
      ctx.strokeStyle = i === 4 ? 'rgba(15, 23, 42, .12)' : 'rgba(15, 23, 42, .08)';
      ctx.setLineDash(i === 4 ? [] : [4, 5]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Cruz
    ctx.strokeStyle = 'rgba(15, 23, 42, .06)';
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy);
    ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR);
    ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    // Norte
    ctx.fillStyle = 'rgba(100, 116, 139, .85)';
    ctx.font = '600 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - maxR - 3);

    if (typeof ubicacion.precisionMetros === 'number') {
      var radio = 16 + escalaLog(ubicacion.precisionMetros) * (maxR - 20);

      ctx.beginPath();
      ctx.arc(cx, cy, radio, 0, Math.PI * 2);
      ctx.fillStyle = hexRgba(color, 0.13);
      ctx.fill();
      ctx.strokeStyle = hexRgba(color, 0.8);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Radio de confianza
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radio * Math.cos(-Math.PI / 4), cy + radio * Math.sin(-Math.PI / 4));
      ctx.strokeStyle = hexRgba(color, 0.35);
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(124, 58, 237, .45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Punto central
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Etiquetas del canvas
    ctx.fillStyle = 'rgba(100, 116, 139, .8)';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('escala logarítmica', 12, alto - 10);

    if (ubicacion.latitud === null) {
      ctx.fillStyle = 'rgba(100, 116, 139, .9)';
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sin coordenadas', cx, cy + maxR * 0.82);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Reporte y payload                                                   */
  /* ------------------------------------------------------------------ */

  function construirPayload() {
    var ubicacion = estado.ubicacion;

    return {
      reporte: {
        titulo: el.reporteTitulo.value.trim() || '(sin título)',
        detalle: el.reporteDetalle.value.trim() || '(sin detalle)',
        creadoEn: new Date().toISOString()
      },
      ubicacion: ubicacion ? {
        origen: ubicacion.origen,
        etiqueta: ubicacion.etiqueta || null,
        latitud: ubicacion.latitud,
        longitud: ubicacion.longitud,
        precisionMetros: ubicacion.precisionMetros,
        calidad: ubicacion.calidad.nivel,
        timestamp: new Date(ubicacion.timestamp).toISOString()
      } : null,
      meta: {
        app: 'GeoReporte',
        version: '1.0.0',
        sistemaCoordenadas: 'WGS84',
        nota: 'precisionMetros equivale a coords.accuracy: radio de confianza del 95 %.'
      }
    };
  }

  function renderizarPayload() {
    if (!estado.ubicacion) {
      el.payloadWrap.hidden = true;
      return;
    }

    el.payloadWrap.hidden = false;
    el.payloadJson.textContent = JSON.stringify(construirPayload(), null, 2);
  }

  function prepararReporte(evento) {
    evento.preventDefault();

    var titulo = el.reporteTitulo.value.trim();

    if (!titulo) {
      mostrarFeedbackReporte('Escribe un título para el reporte.', 'error');
      el.reporteTitulo.focus();
      return;
    }

    if (!estado.ubicacion) {
      mostrarFeedbackReporte('Primero adjunta tu ubicación o elige una zona manual.', 'error');
      iniciarFlujo();

      var reducirPanel = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        el.panelGeo.scrollIntoView({ behavior: reducirPanel ? 'auto' : 'smooth', block: 'center' });
      } catch (fallo) {
        el.panelGeo.scrollIntoView();
      }
      return;
    }

    renderizarPayload();
    el.payloadWrap.hidden = false;
    mostrarFeedbackReporte('Reporte preparado: la ubicación quedó adjunta al paquete.', 'ok');
    mostrarToast('Paquete del reporte generado', 'exito');

    var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      el.payloadWrap.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'nearest' });
    } catch (fallo) {
      el.payloadWrap.scrollIntoView();
    }
  }

  function mostrarFeedbackReporte(mensaje, tipo) {
    el.reporteFeedback.hidden = false;
    el.reporteFeedback.className = 'alerta alerta--simple' + (tipo === 'error' ? ' alerta--error' : '');
    el.reporteFeedback.dataset.estado = tipo;
    el.reporteFeedback.textContent = mensaje;
  }

  function copiarPayload() {
    var texto = el.payloadJson.textContent;
    if (!texto) {
      return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(texto)
        .then(function () {
          mostrarToast('JSON copiado al portapapeles', 'exito');
        })
        .catch(function () {
          copiarConFallback(texto);
        });
      return;
    }

    copiarConFallback(texto);
  }

  function copiarConFallback(texto) {
    var area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();

    try {
      document.execCommand('copy');
      mostrarToast('JSON copiado al portapapeles', 'exito');
    } catch (fallo) {
      mostrarToast('No se pudo copiar. Selecciona el JSON manualmente.', 'error');
    }

    document.body.removeChild(area);
  }

  /* ------------------------------------------------------------------ */
  /* Segundo consumidor: sucursales cercanas                             */
  /* ------------------------------------------------------------------ */

  function buscarSucursales() {
    if (estado.buscandoSucursales) {
      return;
    }

    var htmlOriginal = el.btnSucursales.innerHTML;
    estado.buscandoSucursales = true;
    el.btnSucursales.disabled = true;
    el.btnSucursales.textContent = 'Midiendo en modo rápido…';
    el.sucursalesEstado.dataset.estado = 'cargando';
    el.sucursalesEstado.textContent = 'Solicitando lectura con enableHighAccuracy: false…';
    el.btnPlanBSucursales.hidden = true;

    GeoHelper.obtenerUbicacionActual({
      enableHighAccuracy: false,
      timeout: 6000,
      maximumAge: 60000
    })
      .then(function (ubicacion) {
        estado.buscandoSucursales = false;
        el.btnSucursales.disabled = false;
        el.btnSucursales.innerHTML = htmlOriginal;

        renderizarSucursales(
          ubicacion,
          'Lectura rápida: ' + textoPrecision(ubicacion.precisionMetros) + ' · ' + ubicacion.calidad.etiqueta + '.'
        );
        agregarHistorial(ubicacion, 'rapida');
        actualizarComparativa();
        actualizarDiagnostico(ubicacion);
        actualizarChipPermiso('granted');
        mostrarToast('Sucursales ordenadas por cercanía', 'exito');
      })
      .catch(function (error) {
        estado.buscandoSucursales = false;
        el.btnSucursales.disabled = false;
        el.btnSucursales.innerHTML = htmlOriginal;

        if (estado.ubicacion && typeof estado.ubicacion.latitud === 'number') {
          renderizarSucursales(
            estado.ubicacion,
            'No se pudo medir de nuevo (' + error.message + '). Usamos la ubicación ya adjuntada al reporte.'
          );
          mostrarToast('Se usó la ubicación del reporte', 'error');
        } else {
          el.sucursalesEstado.dataset.estado = 'error';
          el.sucursalesEstado.textContent = error.message + ' Puedes elegir una zona manual.';
          el.btnPlanBSucursales.hidden = false;

          if (error.tipo === 'PERMISSION_DENIED') {
            actualizarChipPermiso('denied');
          }
        }
      });
  }

  function renderizarSucursales(ubicacion, nota) {
    estado.sucursalesVisibles = true;
    el.listaSucursales.innerHTML = '';
    el.sucursalesEstado.dataset.estado = 'ok';
    el.sucursalesEstado.textContent = nota;
    el.btnPlanBSucursales.hidden = true;

    if (typeof ubicacion.latitud !== 'number' || typeof ubicacion.longitud !== 'number') {
      el.sucursalesEstado.dataset.estado = 'error';
      el.sucursalesEstado.textContent = 'La zona manual no tiene coordenadas: no es posible calcular distancias.';
      return;
    }

    var ordenadas = SUCURSALES.map(function (sucursal) {
      var copia = Object.assign({}, sucursal);
      copia.distancia = GeoHelper.distanciaEntreCoordenadas(ubicacion, sucursal);
      return copia;
    }).sort(function (a, b) {
      return a.distancia - b.distancia;
    });

    ordenadas.forEach(function (sucursal, indice) {
      var fila = document.createElement('li');
      if (indice === 0) {
        fila.className = 'sucursal--cercana';
      }

      var icono = document.createElement('span');
      icono.className = 'sucursal__icono';
      icono.appendChild(crearIcono('i-pin'));

      var info = document.createElement('div');
      info.className = 'sucursal__info';

      var nombre = document.createElement('strong');
      nombre.textContent = sucursal.nombre + (indice === 0 ? ' · más cercana' : '');

      var direccion = document.createElement('small');
      direccion.textContent = sucursal.direccion;

      info.appendChild(nombre);
      info.appendChild(direccion);

      var distancia = document.createElement('span');
      distancia.className = 'sucursal__dist';
      distancia.textContent = GeoHelper.formatearDistancia(sucursal.distancia);

      fila.appendChild(icono);
      fila.appendChild(info);
      fila.appendChild(distancia);
      el.listaSucursales.appendChild(fila);
    });
  }

  function textoPrecision(metros) {
    return typeof metros === 'number' ? '±' + metros + ' m' : 'sin accuracy';
  }

  function actualizarComparativa() {
    var lecturaReporte = null;
    var lecturaRapida = null;

    for (var i = 0; i < estado.historial.length; i += 1) {
      var entrada = estado.historial[i];
      if (!lecturaReporte && entrada.contexto === 'reporte' && typeof entrada.precisionMetros === 'number') {
        lecturaReporte = entrada;
      }
      if (!lecturaRapida && entrada.contexto === 'rapida' && typeof entrada.precisionMetros === 'number') {
        lecturaRapida = entrada;
      }
    }

    if (lecturaReporte && lecturaRapida) {
      el.comparativa.hidden = false;
      el.comparativa.textContent = 'Comparativa: reporte ±' + lecturaReporte.precisionMetros +
        ' m (' + (NOMBRES_CALIDAD[lecturaReporte.calidad] || 'sin dato') + ') · lectura rápida ±' +
        lecturaRapida.precisionMetros + ' m (' + (NOMBRES_CALIDAD[lecturaRapida.calidad] || 'sin dato') + ').';
    } else {
      el.comparativa.hidden = true;
      el.comparativa.textContent = '';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Historial                                                           */
  /* ------------------------------------------------------------------ */

  function cargarHistorial() {
    try {
      var crudo = window.localStorage.getItem(CLAVE_HISTORIAL);
      if (crudo) {
        var datos = JSON.parse(crudo);
        if (Array.isArray(datos)) {
          estado.historial = datos.filter(function (entrada) {
            return entrada && typeof entrada.fecha === 'number';
          }).slice(0, MAX_HISTORIAL);
        }
      }
    } catch (fallo) {
      estado.historial = [];
    }

    renderizarHistorial();
  }

  function guardarHistorial() {
    try {
      window.localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(estado.historial));
    } catch (fallo) {
      // Modo privado o cuota llena: el historial sigue en memoria.
    }
  }

  function agregarHistorial(ubicacion, contexto) {
    estado.historial.unshift({
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7),
      fecha: Date.now(),
      contexto: contexto || 'reporte',
      origen: ubicacion.origen,
      etiqueta: ubicacion.etiqueta || '',
      latitud: ubicacion.latitud,
      longitud: ubicacion.longitud,
      precisionMetros: ubicacion.precisionMetros,
      calidad: ubicacion.calidad ? ubicacion.calidad.nivel : 'desconocida'
    });

    estado.historial = estado.historial.slice(0, MAX_HISTORIAL);
    guardarHistorial();
    renderizarHistorial();
  }

  function renderizarHistorial() {
    el.historial.innerHTML = '';

    if (!estado.historial.length) {
      var vacio = document.createElement('li');
      vacio.className = 'historial__vacio';
      vacio.appendChild(crearIcono('i-clock'));
      var textoVacio = document.createElement('p');
      textoVacio.textContent = 'Aún no hay lecturas. Cada medición se guarda solo en este dispositivo.';
      vacio.appendChild(textoVacio);
      el.historial.appendChild(vacio);
      return;
    }

    estado.historial.forEach(function (entrada) {
      var fila = document.createElement('li');

      var cabecera = document.createElement('div');
      cabecera.className = 'historial__fila';

      var detalle = document.createElement('div');
      detalle.className = 'historial__detalle';

      var insignia = document.createElement('span');
      insignia.className = 'insignia insignia--mini';
      insignia.dataset.nivel = entrada.calidad || 'desconocida';
      if (entrada.origen === 'manual') {
        insignia.textContent = 'Manual';
      } else if (typeof entrada.precisionMetros === 'number') {
        insignia.textContent = '±' + entrada.precisionMetros + ' m';
      } else {
        insignia.textContent = 'Sin dato';
      }
      detalle.appendChild(insignia);

      var descripcion = document.createElement('span');
      descripcion.textContent = describirEntrada(entrada);
      detalle.appendChild(descripcion);

      var fecha = document.createElement('span');
      fecha.className = 'historial__fecha';
      fecha.textContent = formatearFechaHistorial(entrada.fecha);

      cabecera.appendChild(detalle);
      cabecera.appendChild(fecha);

      var coordenadas = document.createElement('span');
      coordenadas.className = 'historial__coords';
      coordenadas.textContent = coordenadasDeEntrada(entrada);

      fila.appendChild(cabecera);
      fila.appendChild(coordenadas);
      el.historial.appendChild(fila);
    });
  }

  function describirEntrada(entrada) {
    var texto = NOMBRES_CONTEXTO[entrada.contexto] || 'Lectura';

    if (entrada.etiqueta) {
      texto += ' · ' + entrada.etiqueta;
    }

    if (entrada.contexto !== 'manual' && entrada.calidad) {
      texto += ' · ' + (NOMBRES_CALIDAD[entrada.calidad] || 'sin dato');
    }

    return texto;
  }

  function coordenadasDeEntrada(entrada) {
    if (typeof entrada.latitud !== 'number' || typeof entrada.longitud !== 'number') {
      return 'Sin coordenadas · solo referencia de zona';
    }
    return entrada.latitud.toFixed(5) + ', ' + entrada.longitud.toFixed(5);
  }

  function formatearFechaHistorial(timestamp) {
    try {
      return new Date(timestamp).toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (fallo) {
      return new Date(timestamp).toLocaleString();
    }
  }

  function limpiarHistorial() {
    if (!estado.historial.length) {
      mostrarToast('El historial ya está vacío');
      return;
    }

    estado.historial = [];
    try {
      window.localStorage.removeItem(CLAVE_HISTORIAL);
    } catch (fallo) {
      // Sin localStorage: basta con vaciar el arreglo en memoria.
    }

    renderizarHistorial();
    actualizarComparativa();
    mostrarToast('Historial borrado', 'exito');
  }

  /* ------------------------------------------------------------------ */
  /* Opciones de lectura                                                 */
  /* ------------------------------------------------------------------ */

  function leerOpciones() {
    var timeout = parseInt(el.optTimeout.value, 10);
    var maxAge = parseInt(el.optMaxAge.value, 10);

    estado.opciones = {
      enableHighAccuracy: el.optAlta.checked,
      timeout: isFinite(timeout) ? timeout : 8000,
      maximumAge: isFinite(maxAge) ? maxAge : 0
    };

    el.opcionesNota.textContent = estado.opciones.enableHighAccuracy
      ? 'Alta precisión activa: se pedirá al sistema escanear GPS y Wi-Fi. Si el equipo no tiene GPS, considera desactivarla.'
      : 'Modo rápido: se aceptará Wi-Fi/IP y caché reciente. Menor precisión, menor probabilidad de TIMEOUT.';
  }

  /* ------------------------------------------------------------------ */
  /* Instalación y Service Worker                                        */
  /* ------------------------------------------------------------------ */

  function prepararInstalacion() {
    window.addEventListener('beforeinstallprompt', function (evento) {
      evento.preventDefault();
      estado.instalacion = evento;
      el.btnInstalar.hidden = false;
    });

    window.addEventListener('appinstalled', function () {
      estado.instalacion = null;
      el.btnInstalar.hidden = true;
      mostrarToast('GeoReporte instalado', 'exito');
    });

    el.btnInstalar.addEventListener('click', function () {
      if (!estado.instalacion) {
        return;
      }

      var evento = estado.instalacion;
      estado.instalacion = null;
      el.btnInstalar.hidden = true;
      evento.prompt();

      if (evento.userChoice && typeof evento.userChoice.then === 'function') {
        evento.userChoice
          .then(function (resultado) {
            if (resultado && resultado.outcome === 'accepted') {
              mostrarToast('Instalación aceptada', 'exito');
            }
          })
          .catch(function () {
            // El usuario cerró el diálogo.
          });
      }
    });

    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      el.btnInstalar.hidden = true;
    }
  }

  function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      return;
    }

    var esLocal = window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '[::1]';

    if (window.location.protocol !== 'https:' && !esLocal) {
      return;
    }

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js')
        .then(function (registro) {
          if (registro.waiting) {
            mostrarToast('Nueva versión disponible. Cierra y abre la app.');
          }

          registro.addEventListener('updatefound', function () {
            var nuevo = registro.installing;
            if (!nuevo) {
              return;
            }

            nuevo.addEventListener('statechange', function () {
              if (nuevo.state === 'installed' && navigator.serviceWorker.controller) {
                mostrarToast('Actualización lista: vuelve a abrir la app.');
              }
            });
          });
        })
        .catch(function (error) {
          console.warn('[SW] No se pudo registrar:', error);
        });
    });
  }

  /* ------------------------------------------------------------------ */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
