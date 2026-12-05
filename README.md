## Alejandro Ernesto Renderos Mejia

## alejandro.renderos@salud.gob.sv

## repositorio: https://github.com/alejandrorenderos-tech/Proyecto-Final-Modulo-2.git

# Buscador de productos (JavaScript + API REST)

Aplicación web en HTML, CSS y JavaScript puro que consume la API pública
[DummyJSON Products](https://dummyjson.com/products/search).

## Funcionalidades

- Búsqueda con `q`, `limit=10` y `skip`, con botones **Anterior / Siguiente**.
- Proyección a 6 campos: `id`, `title`, `category`, `price`, `stock`, `images[0]` (con imagen de respaldo).
- Normalización (`trim` + `toLowerCase`) y validación de texto vacío con alerta visual.
- Búsqueda con el botón o con la tecla Enter (`submit` + `preventDefault`).
- Historial `terms` (máx. 5, sin duplicados) mostrado como chips bajo el buscador.
- Caché en memoria: un término ya buscado (escrito o desde un chip) se muestra sin nuevo `fetch`.
- Prevención de XSS (`textContent`, nunca `innerHTML`) y manejo de errores con `try / catch / finally`.

## Estructura

```
buscador-productos-js/
├── index.html
├── css/styles.css
└── js/app.js
```

## Publicar en GitHub Pages

1. Crea un repositorio **público** y sube estos archivos a la raíz.
2. En *Settings → Pages*, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. Tu sitio quedará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.
