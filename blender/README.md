# Arte de Veta Profunda

El diorama de la mina y los siete iconos de inventario se crearon con Blender 4.3.2 y Cycles. El juego usa los WebP exportados, no carga Blender en el navegador.

- `mine.blend`: escena maestra editable con cámara ortográfica, pradera con árboles y flores, estratos de terracota, túneles, minerales, vías, vagonetas, perforadora, ascensor y caseta.
- `render_mine.py`: generación sin dependencias externas. Los modelos se construyen como geometría editable, con materiales e iluminación propios.

Para reconstruir todo desde la raíz del proyecto (sobreescribe los WebP y la escena generada):

```sh
blender -b -t 7 -P blender/render_mine.py
```

El héroe se exporta a 1100 × 910 px. Las vagonetas, perforadora, ascensor y minerales se exportan como iconos transparentes de 256 × 256 px.
