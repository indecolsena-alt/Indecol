# Indecol · Indicadores de delitos en Colombia

Sitio web estático (SENA, Técnico en Programación para Analítica de Datos, ficha 3489367) con los casos reportados por la Policía Nacional (SIEDCO) entre 2020 y 2026. Publicado en https://indecolsena-alt.github.io/Indecol/

## App instalable (PWA)

El sitio se puede instalar en Android desde Chrome ("Instalar app" o "Añadir a pantalla de inicio").
`manifest.webmanifest` y `sw.js` hacen el trabajo: el service worker pide siempre primero la versión nueva
a internet, así que la app se actualiza sola cada vez que se sube algo a GitHub; sin internet muestra la
última copia guardada. Los ZIP de datos no se guardan en el dispositivo.

Para tener un APK: entrar a pwabuilder.com, pegar `https://indecolsena-alt.github.io/Indecol/` y descargar
el paquete Android.

## Prueba automática

```
npm install puppeteer-core
node scripts/prueba_sitio.js http://localhost:8080/index.html "C:/ruta/al/navegador.exe"
```

Revisa en modo claro y oscuro los errores de JavaScript, los desbordes, los textos con poco contraste, los
filtros principales y la ubicación. Conviene correrla antes de subir cambios.

## Peso del repositorio

Cada vez que se regeneran los ZIP de `assets/descargas` el repositorio crece unos 70 MB. Si empieza a pesar
demasiado, publicarlos como "Releases" de GitHub y enlazarlos desde `assets/data/descargas.js`.
