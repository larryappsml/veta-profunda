# Veta Profunda · Valle Dorado

[Jugar gratis en la web](https://larryappsml.github.io/veta-profunda/). Juego 3D de exploración y minería en primera persona, pensado para Safari en iPhone. No requiere cuenta ni servidor. La [mina clásica](https://larryappsml.github.io/veta-profunda/classic.html) sigue disponible y conserva su propio guardado.

- **Móvil:** pulgar izquierdo sobre el mando para caminar; arrastra por la escena para mirar. Apunta a una piedra y mantén **Picar**. También puedes tocar una piedra que tengas al alcance.
- **Ordenador:** WASD para caminar, Shift para correr, arrastra para mirar, Espacio para picar, E para la sede y M para el mapa.
- Explora nueve zonas generadas a partir de una semilla. Lleva el mineral a la sede para venderlo y cambiar el martillito por un pico, un taladro, una excavadora y un láser. Romper vetas distintas y mejorar herramienta abre nuevas zonas.
- Destina robots a las zonas abiertas. Extraen de los mismos yacimientos y depositan el material en la sede. El progreso sin conexión se calcula durante un máximo de cuatro horas por ausencia.
- Safari: **Compartir → Añadir a pantalla de inicio**. El progreso es local al navegador o a la instalación; no hay sincronización entre dispositivos.

## Desarrollo

HTML/CSS/JavaScript nativos y WebGL. Sin descargadores de librerías ni dependencias runtime. Para ejecutarlo localmente, sirve el directorio con `python3 -m http.server 8000`. Ejecuta `node --test tests/*.test.mjs` para probar el mundo, las mejoras, los robots y la economía.
Los [17 modelos editables de Blender](blender/README.md) se exportan como geometría 3D real, con escala métrica. Los renders de las cuatro galerías se utilizan solo en la edición clásica.
