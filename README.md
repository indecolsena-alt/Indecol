# Indecol · Indicadores de delitos en Colombia

[![Prueba del sitio](https://github.com/indecolsena-alt/Indecol/actions/workflows/prueba.yml/badge.svg)](https://github.com/indecolsena-alt/Indecol/actions/workflows/prueba.yml)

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

## Actualizar los datos

Desde la raíz del proyecto, con la base en `DataBase/` (no se sube a GitHub):

1. `python scripts/actualizar_datos.py "Delitos Actualizar"` reemplaza los años nuevos en los CSV fuente.
2. `python scripts/corregir_datos.py` corrige los lugares.
3. `python scripts/generar_catalogo.py` y luego los demás generadores que haga falta
   (`generar_modalidad.py`, `generar_municipios.py`, `generar_perfiles.py`, `generar_jovenes.py`, `generar_incautaciones.py`).
4. `python scripts/generar_descargas.py` rehace los ZIP de `assets/descargas` y `assets/data/descargas.js`.
5. Subir el cambio de versión en `index.html` (`?v=...`) para que los navegadores no usen copias viejas.
6. Probar con `node scripts/prueba_sitio.js` antes de subir.

## Licencia y fuente

Las cifras pertenecen a la Policía Nacional de Colombia (SIEDCO). Indecol es un proyecto formativo del SENA y
no es un sitio oficial. Se pueden consultar, citar y compartir mencionando a Indecol y a la Policía Nacional.

## Registro de cambios

Ver `CAMBIOS.md`.

## Prueba de uso con personas

Ver `docs/prueba-de-uso.md` (tareas y encuesta).

## Guion de demostración

Ver `docs/guion-demostracion.md`.

## Informes y documentación

Los PDF e informes del proyecto están en `docs/informes/`.
