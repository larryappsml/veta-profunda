# Veta Profunda · Valle Dorado

[Jugar gratis en la web](https://larryappsml.github.io/veta-profunda/). Juego 3D de exploración y minería en primera persona, pensado para Safari en iPhone. No requiere cuenta ni servidor. La [mina clásica](https://larryappsml.github.io/veta-profunda/classic.html) sigue disponible y conserva su propio guardado.

- **Móvil:** pulgar izquierdo sobre el mando para caminar; arrastra por la escena para mirar. Apunta a una piedra y mantén **Picar**. Toca una máquina a tu alcance o pulsa **Usar**.
- **Ordenador:** WASD para caminar, Shift para correr, arrastra para mirar, Espacio para picar, E para usar y M para el mapa.
- **Primer encargo:** arranca mineral de cobre, camina a la trituradora que ya está instalada al oeste de la cabaña, procesa dos unidades y vende el polvo en el puesto al este. El botón de la brújula indica el próximo sitio sin abrirlo a distancia.
- **Cabaña:** entra por la puerta. Las herramientas se compran en los expositores; el banco de mejoras aumenta movimiento, ritmo de picado y precio de venta. En la mesa de proyectos hay planos y robots; el almacén libera la mochila.
- **Parcela:** lleva un plano a uno de los solares libres y colócalo físicamente. El horno convierte polvo en lingotes, la pulidora procesa lingotes y la mezcladora permite combinar distintos minerales. Mejora cada instalación para ampliar la cola o producir más rápido. Se venden los productos procesados, no el mineral en bruto.
- **Extracción:** nueve zonas delimitadas con caminos, desniveles y entradas. Los robots y la extractora trabajan sobre depósitos reales y dejan mineral en el almacén. La extractora se coloca cerca de una veta. Hay hasta cuatro horas de producción acumulada por ausencia.
- Safari: **Compartir → Añadir a pantalla de inicio**. El progreso es local al navegador o a la instalación; no hay sincronización entre dispositivos.

## Desarrollo

HTML/CSS/JavaScript nativos y WebGL. Sin dependencias runtime. Para ejecutarlo localmente, sirve el directorio con `python3 -m http.server 8000`. Ejecuta `node --test tests/*.test.mjs` para probar las mecánicas y la economía.
Los [27 modelos editables de Blender](blender/README.md) son geometría 3D real. Los renders de las cuatro galerías se utilizan solo en la edición clásica.
