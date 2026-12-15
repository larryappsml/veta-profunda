# Veta Profunda ⛏️

Tycoon incremental para móvil. Empieza picando cobre, automatiza la extracción,
amplía la logística y desciende a vetas de más valor. La mina ocupa la pantalla y los menús se abren sobre el escenario.

## En el iPhone

Abre el enlace de juego en Safari. Pulsa **Compartir → Añadir a pantalla de inicio**
y, si aparece, activa **Abrir como app web**. Empieza tu partida desde el icono: Safari puede guardar el progreso por separado. El progreso se guarda localmente;
no se comparte entre dispositivos. Después de una primera carga completa, los
archivos del juego se guardan para poder volver a abrirlo sin conexión.

## En local

No requiere instalación ni dependencias JavaScript. Desde la raíz:

```sh
python3 -m http.server 8080
```

Abre <http://localhost:8080/>. Sirve los archivos por HTTP; no se recomienda
abrir el HTML como archivo local.

## Proyecto

- `engine.mjs`: economía y progresión.
- `game.js`, `index.html`, `style.css`: interfaz jugable.
- `assets/`: diorama, maquinaria, minerales e iconos optimizados para web.
- `blender/`: fuentes editables de la escena y de los modelos.
- `manifest.webmanifest`, `sw.js`, `pwa.js`: instalación y caché offline.

GitHub Pages puede publicar directamente la raíz de la rama `main`
(**Settings → Pages → Deploy from a branch**). No hay claves, cuentas,
bibliotecas externas ni analítica.
