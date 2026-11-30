# GeoReporte — PWA de geolocalización consciente

Práctica del **Tema 6.3**: módulo reutilizable de geolocalización, consentimiento previo explicado, diagnóstico de precisión y plan B manual. Todo con **JavaScript Vanilla**, sin librerías y sin `async`/`await`.

- **App:** https://TU-USUARIO.github.io/geolocalizacion/
- **Repositorio:** https://github.com/TU-USUARIO/geolocalizacion

> Sustituye `TU-USUARIO` después de publicar en GitHub Pages. La app debe abrirse por **HTTPS** (o `localhost`): la API de Geolocalización no funciona en `file://`.

## Qué demuestra

| Requisito del tema | Dónde se ve |
| --- | --- |
| Módulo reutilizable | `geo-helper.js`, cargado antes de `app.js` |
| Solo Promises, sin `async`/`await` | `new Promise(...)` + `.then()` / `.catch()` en todo el proyecto |
| UX ética antes del permiso nativo | Tarjeta “¿Por qué pedimos tu ubicación?” con beneficios y alternativa manual |
| Estados `granted`, `prompt`, `denied` | `consultarEstadoPermisoGeo()` y paneles dedicados |
| `TIMEOUT` y errores de GPS | Mensaje traducido, pista contextual y reintento rápido |
| Diagnóstico de `coords.accuracy` | “Precisión GPS Alta” (< 30 m) / “Ubicación Aproximada (Wi-Fi / IP)” (≥ 30 m) |
| Plan B obligatorio | Selector de zona manual siempre disponible |
| iOS WebKit | La lectura solo se dispara desde un clic real del usuario |
| Laptop sin GPS | Lectura de baja precisión (`enableHighAccuracy: false`) y aviso de TIMEOUT |
| PWA instalable y offline | `manifest.json`, iconos, `sw.js` con app shell precacheado |

## Estructura

```
geolocalizacion/
├── index.html          # Interfaz, estados y tarjetas explicativas
├── styles.css          # Diseño responsive (escritorio de 2 columnas / móvil)
├── geo-helper.js       # Módulo reutilizable (API pública + globales)
├── app.js              # Flujo de UI, historial, reporte y sucursales
├── sw.js               # Service Worker: precache + offline
├── manifest.json       # Metadatos e iconos de la PWA
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    ├── maskable-512.png
    └── apple-touch-icon.png
```

## API de `geo-helper.js`

Se expone como `window.GeoHelper` y, para comodidad, algunas funciones también quedan globales:

```js
obtenerUbicacionActual(opciones)        // Promise<UbicacionNormalizada>
consultarEstadoPermisoGeo()             // Promise<'granted' | 'denied' | 'prompt'>
vigilarEstadoPermisoGeo(callback)       // Promise<function detener()>
normalizarUbicacionManual(zona)         // UbicacionNormalizada
clasificarPrecision(metros)             // { nivel, etiqueta, descripcion }
distanciaEntreCoordenadas(a, b)         // metros (Haversine)
formatearDistancia(metros)              // '850 m' | '12,4 km'
traducirErrorGeolocalizacion(error)     // string en español
```

### Contrato de salida

```js
{
  latitud: 19.4326,
  longitud: -99.1332,
  precisionMetros: 12,          // coords.accuracy redondeado
  precisionExacta: 12.4,
  calidad: { nivel: 'alta', etiqueta: 'Precisión GPS Alta', ... },
  timestamp: 1760000000000,
  altitud: null, rumbo: null, velocidad: null,
  origen: 'gps' | 'manual',
  etiqueta: null, detalle: ''
}
```

### Umbrales de precisión

- `< 30 m` → **Precisión GPS Alta** (GPS/GNSS o Wi-Fi bien mapeado).
- `30–150 m` → **Ubicación Aproximada (Wi-Fi / IP)** (triangulación Wi-Fi o celda).
- `> 150 m` → **Ubicación Aproximada (Wi-Fi / IP)** (probablemente solo IP).
- Sin dato → **Sin medición**.

### Errores normalizados

`geo-helper.js` convierte los errores nativos en un `Error` con `tipo`:

- `PERMISSION_DENIED` (código 1)
- `POSITION_UNAVAILABLE` (código 2)
- `TIMEOUT` (código 3)
- `NO_SOPORTADO`, `CONTEXTO_INSEGURO`, `DESCONOCIDO`

## Ejecutar en local

La geolocalización exige contexto seguro. `localhost` cuenta como seguro; una IP de la red local por HTTP no.

```bash
# Desde la carpeta del proyecto
python -m http.server 8765 --bind 127.0.0.1
```

Abre `http://127.0.0.1:8765/`. Para probar desde el teléfono, publica en GitHub Pages o usa un túnel HTTPS.

## Publicar en GitHub Pages

```bash
git init
git add .
git commit -m "PWA GeoReporte: geolocalización con consentimiento y plan B"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/geolocalizacion.git
git push -u origin main
```

En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**. La URL queda como `https://TU-USUARIO.github.io/geolocalizacion/`.

Rutas relativas (`./geo-helper.js`, `./app.js`, `start_url: "./"`) para que funcione igual en la raíz o en un subdirectorio de Pages.

## Prueba sugerida en vivo

1. **Escritorio:** abre la app, pulsa “Adjuntar mi ubicación”. Observa el permiso nativo y el valor de `coords.accuracy`. En laptop suele salir “Ubicación Aproximada (Wi-Fi / IP)”.
2. **Cambia la precisión:** con los controles de `PositionOptions`, activa/desactiva `enableHighAccuracy`, ajusta `timeout` y `maximumAge`, y vuelve a medir.
3. **TIMEOUT:** pon un `timeout` muy bajo (por ejemplo 1 ms) o desactiva la ubicación del sistema. Aparece el error y el botón “Reintentar en modo rápido”.
4. **Denegado:** bloquea el permiso desde el candado del navegador. La app muestra instrucciones y el plan B manual, sin bloquear el reporte.
5. **Móvil:** repite el flujo. En iOS el primer toque debe ser un clic real; Safari y la PWA instalada piden permiso por separado.
6. **Offline:** con la app ya cargada, activa modo avión y recarga. El Service Worker sirve el app shell.
7. **Historial:** compara las lecturas de laptop y teléfono; se guardan en `localStorage` (`georeporte.historial.v1`).

## Defensa técnica en 60 segundos

- **¿Por qué una tarjeta antes del diálogo nativo?** Porque el permiso del sistema es irreversible desde la app y muy fácil de negar por desconfianza. Explicamos el beneficio, el uso concreto y la alternativa manual antes de gastar el único prompt.
- **¿Cómo se consulta el permiso sin pedirlo?** `navigator.permissions.query({ name: 'geolocation' })` devuelve `granted`, `prompt` o `denied`. Si la API no existe o falla (Safari/WebViews), asumimos `prompt` y dejamos que el clic del usuario decida.
- **¿Por qué no se pide ubicación al cargar?** WebKit exige un gesto del usuario para las APIs sensibles. Además, pedirla al inicio rompe la confianza y gasta el permiso sin contexto.
- **¿Qué significa `accuracy`?** Es el radio de incertidumbre en metros con un nivel de confianza del 95 %. No es “la velocidad” ni “la señal”: un valor de 1 200 m indica que el punto puede estar en cualquier parte de un círculo de 1,2 km.
- **¿Por qué `maximumAge: 0` en la app?** Para que “Volver a medir” fuerce una lectura fresca y se pueda comparar la precisión real. El módulo conserva `30000` por defecto para usos donde una posición reciente es suficiente.
- **¿Qué pasa si `enableHighAccuracy: true` en una laptop?** El navegador intenta escanear Wi-Fi durante más tiempo; sin GPS puede tardar y terminar en `TIMEOUT`. Por eso existe el reintento con `enableHighAccuracy: false` y el plan B manual.
- **¿Por qué el plan B no es opcional?** Porque la ubicación es un dato que el usuario puede negar o que el hardware puede no tener. El reporte debe poder completarse igual; la zona manual deja explícito que no hay medición GPS.
- **¿Cómo funciona el offline?** `sw.js` precachea el app shell (incluido `geo-helper.js`) en `install`, limpia versiones viejas en `activate`, usa network-first para navegación y cache-first con revalidación para estáticos.
- **¿Por qué todo con Promises?** El enunciado lo exige y además permite encadenar `.then()`/`.catch()` sin transpiladores ni `async`/`await`, manteniendo compatibilidad con navegadores antiguos.

## Notas y límites

- La demo **no envía datos a ningún servidor**; el reporte se genera en el navegador y el historial vive en `localStorage`.
- Las zonas manuales son referencias de la Zona Metropolitana del Valle de México; “Otra zona” guarda solo la etiqueta, sin coordenadas.
- La precisión real depende del dispositivo, del navegador, del sistema operativo y del entorno (interior/exterior, Wi-Fi, VPN, etc.).
- En iOS, restablecer permisos en **Ajustes → Safari** no cambia los de la PWA instalada, y viceversa.
